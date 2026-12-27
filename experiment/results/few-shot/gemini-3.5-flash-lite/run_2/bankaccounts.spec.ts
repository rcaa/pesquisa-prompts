/// <reference types="cypress" />

describe("Bank Accounts", () => {
  let testUser: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "tara_snyder" }).then((user) => {
      testUser = user;
    });
  });

  it("should display existing bank accounts for the logged-in user", () => {
    cy.loginByXstate("tara_snyder");
    cy.visit("/bankaccounts");

    cy.getBySel("bankaccount-list").should("be.visible");
    cy.database("filter", "bankAccounts", { userId: testUser.id }).then((accounts: any[]) => {
      accounts.forEach((account) => {
        cy.getBySel(`bankaccount-list-item-${account.id}`).should("contain", account.bankName);
      });
    });
  });

  it("should validate bank account form inputs and keep submit disabled when invalid", () => {
    cy.loginByXstate("tara_snyder");
    cy.visit("/bankaccounts/new");

    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Invalid bankName (< 5 chars)
    cy.getBySel("bankaccount-bankName-input").type("Bank").blur();
    cy.getBySel("bankaccount-bankName-input").parent().should("contain", "Must contain at least 5 characters");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fix bankName, invalid routingNumber (!= 9 digits)
    cy.getBySel("bankaccount-bankName-input").clear().type("First National").blur();
    cy.getBySel("bankaccount-routingNumber-input").type("12345").blur();
    cy.getBySel("bankaccount-routingNumber-input").parent().should("contain", "Must contain a valid routing number");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fix routingNumber, invalid accountNumber (< 9 digits)
    cy.getBySel("bankaccount-routingNumber-input").clear().type("123456789").blur();
    cy.getBySel("bankaccount-accountNumber-input").type("12345").blur();
    cy.getBySel("bankaccount-accountNumber-input").parent().should("contain", "Must contain at least 9 digits");
    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("should successfully create a new bank account and display it in the list", () => {
    cy.server();
    cy.route("POST", "/bankAccounts").as("createBankAccount");

    cy.loginByXstate("tara_snyder");
    cy.visit("/bankaccounts");

    cy.getBySel("bankaccount-new").click();
    cy.url().should("include", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type("Community Trust Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("987654321");
    cy.getBySel("bankaccount-accountNumber-input").type("12345678901");
    cy.getBySel("bankaccount-submit").click();

    cy.wait("@createBankAccount").its("status").should("equal", 200);
    cy.url().should("include", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("contain", "Community Trust Bank");
  });

  it("should successfully delete a bank account", () => {
    cy.server();
    cy.route("DELETE", "/bankAccounts/*").as("deleteBankAccount");

    cy.loginByXstate("tara_snyder");
    cy.visit("/bankaccounts");

    cy.database("find", "bankAccounts", { userId: testUser.id, isDeleted: false }).then((account: any) => {
      cy.getBySel(`bankaccount-list-item-${account.id}`).within(() => {
        cy.getBySel("bankaccount-delete").click();
      });

      cy.wait("@deleteBankAccount").its("status").should("equal", 200);
      cy.getBySel(`bankaccount-list-item-${account.id}`).should("contain", "(Deleted)");
    });
  });

  it("should display empty list message when user has no bank accounts", () => {
    cy.database("filter", "bankAccounts", { userId: testUser.id }).then((accounts: any[]) => {
      accounts.forEach((account) => {
        cy.task("database", { entity: "bankAccounts", query: { id: account.id }, operation: "find" }); // fallback or direct api if needed, but we can rely on seed or removing via delete
      });
    });

    // Seed/mock a user with no bank accounts or delete existing ones via API / UI
    cy.loginByXstate("tara_snyder");
    
    // Cleanup any existing accounts for test user via database task or delete them
    cy.database("filter", "bankAccounts", { userId: testUser.id }).then((accounts: any[]) => {
      accounts.forEach((acc) => {
        cy.request("DELETE", `${Cypress.env("apiUrl")}/bankAccounts/${acc.id}`);
      });
    });

    cy.visit("/bankaccounts");
    cy.getBySel("empty-list-header").should("be.visible").and("contain", "No Bank Accounts");
  });
});
