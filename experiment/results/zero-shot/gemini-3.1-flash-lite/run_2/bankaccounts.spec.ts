import { User } from "../../../src/models";

describe("Bank Accounts", () => {
  let user: User;

  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByApi("Katharina_Bernier").then((res) => {
      user = res.body.user;
    });
    cy.visit("/bankaccounts");
  });

  it("should display a list of bank accounts", () => {
    cy.getBySel("bankaccount-list").should("be.visible");
    cy.getBySelLike("bankaccount-list-item").should("have.length.at.least", 1);
  });

  it("should show empty state when no bank accounts exist", () => {
    // Seed a user with no bank accounts or delete existing ones
    cy.database("find", "users", { username: "Tavares_Borer" }).then((u: any) => {
      cy.loginByApi(u.username);
      cy.visit("/bankaccounts");
      cy.getBySel("empty-list-header").should("contain", "No Bank Accounts");
    });
  });

  it("should validate bank account form fields", () => {
    cy.getBySel("bankaccount-new").click();
    cy.getBySel("bankaccount-submit").should("be.disabled");

    cy.getBySel("bankaccount-bankName-input").type("Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123");
    cy.getBySel("bankaccount-accountNumber-input").type("123");
    
    cy.getBySel("bankaccount-submit").should("be.disabled");
    
    // Check error messages
    cy.getBySel("bankaccount-bankName-input").blur();
    cy.contains("Must contain at least 5 characters").should("be.visible");
  });

  it("should create a new bank account", () => {
    cy.getBySel("bankaccount-new").click();
    
    cy.getBySel("bankaccount-bankName-input").type("New Test Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789012");
    
    cy.getBySel("bankaccount-submit").click();
    
    cy.location("pathname").should("equal", "/bankaccounts");
    cy.contains("New Test Bank").should("be.visible");
  });

  it("should delete a bank account", () => {
    // Find an existing account to delete
    cy.database("find", "bankaccounts", { userId: user.id }).then((account: any) => {
      cy.getBySel(`bankaccount-list-item-${account.id}`)
        .find("[data-test=bankaccount-delete]")
        .click();
      
      // Verify it is marked as deleted
      cy.getBySel(`bankaccount-list-item-${account.id}`).should("contain", "(Deleted)");
      cy.getBySel(`bankaccount-list-item-${account.id}`)
        .find("[data-test=bankaccount-delete]")
        .should("not.exist");
    });
  });

  it("should navigate to create bank account page", () => {
    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("equal", "/bankaccounts/new");
    cy.getBySel("bankaccount-form").should("be.visible");
  });
});
