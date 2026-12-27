/// <reference types="cypress" />

describe("Bank Accounts", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate("Kathryn_Koss");
    cy.visit("/bankaccounts");
  });

  it("should display a list of bank accounts", () => {
    cy.getBySel("bankaccount-list").should("be.visible");
    cy.getBySelLike("bankaccount-list-item").should("have.length.at.least", 1);
  });

  it("should create a new bank account", () => {
    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("equal", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type("New Test Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789012");
    cy.getBySel("bankaccount-submit").click();

    cy.location("pathname").should("equal", "/bankaccounts");
    cy.contains("New Test Bank").should("be.visible");
  });

  it("should show validation errors for invalid inputs", () => {
    cy.getBySel("bankaccount-new").click();

    // Test short bank name
    cy.getBySel("bankaccount-bankName-input").type("Bank");
    cy.getBySel("bankaccount-routingNumber-input").click();
    cy.contains("Must contain at least 5 characters").should("be.visible");

    // Test invalid routing number length
    cy.getBySel("bankaccount-routingNumber-input").type("123");
    cy.getBySel("bankaccount-accountNumber-input").click();
    cy.contains("Must contain a valid routing number").should("be.visible");

    // Test invalid account number length
    cy.getBySel("bankaccount-accountNumber-input").type("123");
    cy.getBySel("bankaccount-bankName-input").click();
    cy.contains("Must contain at least 9 digits").should("be.visible");

    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("should delete a bank account", () => {
    // Ensure we have an account to delete
    cy.getBySelLike("bankaccount-list-item")
      .first()
      .then(($el) => {
        const itemId = $el.attr("data-test")?.split("-").pop();
        cy.getBySel("bankaccount-delete").first().click();
        cy.getBySel(`bankaccount-list-item-${itemId}`).should("contain", "(Deleted)");
      });
  });

  it("should show empty state when no bank accounts exist", () => {
    // Use database task to remove accounts for this user
    cy.database("find", "users", { username: "Kathryn_Koss" }).then((user: any) => {
      cy.database("filter", "bankaccounts", { userId: user.id }).then((accounts: any) => {
        accounts.forEach((account: any) => {
          cy.request("DELETE", `${Cypress.env("apiUrl")}/bankAccounts/${account.id}`);
        });
      });
    });

    cy.reload();
    cy.getBySel("empty-list-header").should("contain", "No Bank Accounts");
  });
});
