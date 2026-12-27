/// <reference types="cypress" />

describe("Bank Accounts", () => {
  let user: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((foundUser: any) => {
      user = foundUser;
      cy.loginByApi(user.username);
    });

    cy.visit("/bankaccounts");
  });

  it("should display the list of bank accounts for the user", () => {
    cy.getBySel("bankaccount-list").should("be.visible");
    cy.getBySelLike("bankaccount-list-item").should("have.length.at.least", 1);
  });

  it("should allow a user to create a new bank account", () => {
    cy.server();
    cy.route("POST", "/bankAccounts").as("createBankAccount");

    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("equal", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type("First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");
    cy.getBySel("bankaccount-submit").click();

    cy.wait("@createBankAccount").its("status").should("equal", 200);

    cy.location("pathname").should("equal", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("contain", "First National Bank");
  });

  it("should display form validation errors when inputs are invalid", () => {
    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("equal", "/bankaccounts/new");

    // Bank Name too short (< 5 characters)
    cy.getBySel("bankaccount-bankName-input").type("Bank").blur();
    cy.get("#bankaccount-bankName-input-helper-text").should(
      "contain",
      "Must contain at least 5 characters"
    );

    // Routing number invalid length (!= 9 digits)
    cy.getBySel("bankaccount-routingNumber-input").type("1234567").blur();
    cy.get("#bankaccount-routingNumber-input-helper-text").should(
      "contain",
      "Must contain a valid routing number"
    );

    // Account number too short (< 9 digits)
    cy.getBySel("bankaccount-accountNumber-input").type("12345").blur();
    cy.get("#bankaccount-accountNumber-input-helper-text").should(
      "contain",
      "Must contain at least 9 digits"
    );

    // Account number too long (> 12 digits)
    cy.getBySel("bankaccount-accountNumber-input").clear().type("1234567890123").blur();
    cy.get("#bankaccount-accountNumber-input-helper-text").should(
      "contain",
      "Must contain no more than 12 digits"
    );

    // Save button should remain disabled when form is invalid
    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("should soft-delete an existing bank account", () => {
    cy.server();
    cy.route("DELETE", "/bankAccounts/*").as("deleteBankAccount");

    cy.getBySelLike("bankaccount-list-item")
      .first()
      .within(() => {
        cy.getBySel("bankaccount-delete").click();
      });

    cy.wait("@deleteBankAccount").its("status").should("equal", 200);

    cy.getBySelLike("bankaccount-list-item")
      .first()
      .should("contain", "(Deleted)");
  });

  it("should display an empty state when user has no active bank accounts", () => {
    cy.server();
    cy.route("GET", "/bankAccounts", { results: [] }).as("getBankAccounts");

    cy.visit("/bankaccounts");
    cy.wait("@getBankAccounts");

    cy.getBySel("empty-list-header").should("contain", "No Bank Accounts");
    cy.getBySel("bankaccount-list").should("not.exist");
  });
});
